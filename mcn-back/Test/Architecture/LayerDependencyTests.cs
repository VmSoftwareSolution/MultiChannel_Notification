using ApiMarker = Api.Startup;
using ApplicationMarker = Application.DependencyInjection;
using CoreMarker = Core.Entities.BaseEntity;
using InfrastructureMarker = Infrastructure.DependencyInjection;

namespace Test.Architecture
{
    using System.Reflection;
    using NetArchTest.Rules;

    /// <summary>
    /// Reglas de la arquitectura hexagonal: las dependencias solo apuntan hacia el dominio (Core).
    /// </summary>
    [Trait("Category", "Architecture")]
    public class LayerDependencyTests
    {
        private const string ApiNamespace = "Api";
        private const string ApplicationNamespace = "Application";
        private const string InfrastructureNamespace = "Infrastructure";

        private static readonly Assembly CoreAssembly = typeof(CoreMarker).Assembly;
        private static readonly Assembly ApplicationAssembly = typeof(ApplicationMarker).Assembly;
        private static readonly Assembly InfrastructureAssembly = typeof(InfrastructureMarker).Assembly;
        private static readonly Assembly ApiAssembly = typeof(ApiMarker).Assembly;

        [Fact]
        public void Core_NoDebeDependerDeOtrasCapas()
        {
            var result = Types.InAssembly(CoreAssembly)
                .ShouldNot()
                .HaveDependencyOnAny(ApplicationNamespace, InfrastructureNamespace, ApiNamespace)
                .GetResult();

            result.IsSuccessful.Should().BeTrue(Describe(result));
        }

        [Fact]
        public void Application_NoDebeDependerDeInfrastructureNiApi()
        {
            var result = Types.InAssembly(ApplicationAssembly)
                .ShouldNot()
                .HaveDependencyOnAny(InfrastructureNamespace, ApiNamespace)
                .GetResult();

            result.IsSuccessful.Should().BeTrue(Describe(result));
        }

        [Fact]
        public void Infrastructure_NoDebeDependerDeApi()
        {
            var result = Types.InAssembly(InfrastructureAssembly)
                .ShouldNot()
                .HaveDependencyOn(ApiNamespace)
                .GetResult();

            result.IsSuccessful.Should().BeTrue(Describe(result));
        }

        [Fact]
        public void Core_NoDebeUsarFrameworksDeInfraestructura()
        {
            var result = Types.InAssembly(CoreAssembly)
                .ShouldNot()
                .HaveDependencyOnAny("Microsoft.AspNetCore", "Microsoft.EntityFrameworkCore", "MediatR", "FluentValidation")
                .GetResult();

            result.IsSuccessful.Should().BeTrue(Describe(result));
        }

        [Fact]
        public void Api_NoDebeContenerTiposDeDominio()
        {
            var result = Types.InAssembly(ApiAssembly)
                .ShouldNot()
                .Inherit(typeof(CoreMarker))
                .GetResult();

            result.IsSuccessful.Should().BeTrue(Describe(result));
        }

        private static string Describe(TestResult result)
        {
            var failingTypes = result.FailingTypeNames ?? [];
            return $"estos tipos rompen la regla: {string.Join(", ", failingTypes)}";
        }
    }
}
